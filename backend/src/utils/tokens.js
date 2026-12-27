import jwt from "jsonwebtoken";

const ALGORITHM = "HS256";

export function signAppToken(user, jwtConfig) {
  return jwt.sign(
    {
      role: user.role,
    },
    jwtConfig.secret,
    {
      algorithm: ALGORITHM,
      subject: String(user.id),
      issuer: jwtConfig.issuer,
      expiresIn: jwtConfig.expiresIn,
    }
  );
}

export function verifyAppToken(token, jwtConfig) {
  return jwt.verify(token, jwtConfig.secret, {
    algorithms: [ALGORITHM],
    issuer: jwtConfig.issuer,
  });
}
