import krikbuzzCrestImg from "../assets/krikbuzz-logo.png";

/**
 * 3D rendered metallic gold-and-navy KRIKBUZZ esports cricket crest logo
 * with true alpha transparency (no black background box or halo).
 */
export default function KrikbuzzShieldLogo({ width = 360 }) {
  return (
    <img
      src={krikbuzzCrestImg}
      alt="Krikbuzz Live cricket crest logo"
      width={width}
      height={width}
      className="arena-crest-img"
      decoding="async"
    />
  );
}
