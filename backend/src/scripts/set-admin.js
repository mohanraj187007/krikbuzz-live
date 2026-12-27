import bcrypt from "bcryptjs";
import readline from "node:readline";
import { loadConfig } from "../config/env.js";
import { createPool } from "../db/pool.js";
import { isValidEmail, normalizeEmail, normalizeName, validatePassword } from "../utils/validation.js";

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--email" && argv[i + 1]) {
      args.email = argv[++i];
    } else if (token === "--name" && argv[i + 1]) {
      args.name = argv[++i];
    } else if (token === "--help" || token === "-h") {
      args.help = true;
    }
  }
  return args;
}

function promptPassword(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer);
    });
  });
}

function printUsage() {
  console.log(`
Usage:
  Promote an existing user to admin:
    npm --prefix backend run admin:set -- --email user@example.com

  Create a new admin user (reads password from ADMIN_PASSWORD env var or prompts):
    npm --prefix backend run admin:set -- --email admin@example.com --name "Match Admin"
  `);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || !args.email) {
    printUsage();
    process.exit(args.help ? 0 : 1);
  }

  const email = normalizeEmail(args.email);
  if (!isValidEmail(email)) {
    console.error("Error: Please provide a valid email address via --email.");
    process.exit(1);
  }

  const config = loadConfig();
  const pool = createPool(config.db);

  try {
    const [existing] = await pool.execute(
      "SELECT id, name, email, role FROM users WHERE email = ? LIMIT 1",
      [email]
    );

    if (existing.length > 0) {
      const user = existing[0];
      if (user.role === "admin") {
        console.log(`User ${user.email} (id=${user.id}) is already an admin.`);
        return;
      }

      await pool.execute("UPDATE users SET role = 'admin' WHERE id = ?", [user.id]);
      console.log(`Promoted ${user.email} (id=${user.id}) to role "admin".`);
      return;
    }

    const name = normalizeName(args.name);
    if (!name || name.length < 2) {
      console.error(
        `No existing user found for ${email}. To create a new admin user, also pass --name "Full Name".`
      );
      process.exit(1);
    }

    const password =
      process.env.ADMIN_PASSWORD ||
      (await promptPassword("Enter password for new admin (min 8 chars, upper, lower, number): "));

    const passwordError = validatePassword(password);
    if (passwordError) {
      console.error(`Error: ${passwordError}`);
      process.exit(1);
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const [result] = await pool.execute(
      "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'admin')",
      [name.slice(0, 120), email, passwordHash]
    );

    console.log(`Created admin user ${email} (id=${result.insertId}).`);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("Failed to set admin:", err.message);
  process.exit(1);
});
