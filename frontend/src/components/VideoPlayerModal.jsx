import { useEffect, useState } from "react";

/**
 * Reusable Match Preview Video Player modal.
 * - Supports authorized MP4 videos (<video controls playsInline>) and official
 *   privacy-enhanced YouTube embeds (youtube-nocookie.com).
 * - Never autoplays with sound.
 * - Stops playback immediately on close by unmounting the media element.
 */
export default function VideoPlayerModal({ video, onClose }) {
  const [mediaError, setMediaError] = useState(false);

  useEffect(() => {
    setMediaError(false);
  }, [video?.id]);

  useEffect(() => {
    if (!video) return undefined;
    function onKeyDown(e) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [video, onClose]);

  if (!video) return null;

  const hasMp4 = video.videoType === "mp4" && Boolean(video.videoUrl);
  const hasYouTube = video.videoType === "youtube" && Boolean(video.youtubeId);
  const canPlay = (hasMp4 || hasYouTube) && !mediaError;

  return (
    <div
      className="video-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="video-modal-title"
      onClick={onClose}
    >
      <div className="video-modal-card card" onClick={(e) => e.stopPropagation()}>
        <div className="video-modal-header">
          <div>
            <div className="match-badges">
              <span className="format-badge">{video.category}</span>
              {video.isSimulated && <span className="status-pill status-pill--sim">SIMULATED</span>}
            </div>
            <h3 id="video-modal-title" className="video-modal-title">
              {video.title}
            </h3>
            {video.teams && <span className="video-modal-teams">{video.teams}</span>}
          </div>

          <button
            type="button"
            className="icon-btn video-modal-close"
            onClick={onClose}
            aria-label="Close video player"
          >
            ✕
          </button>
        </div>

        <div
          className="video-modal-stage"
          style={{
            position: "relative",
            width: "100%",
            aspectRatio: "16 / 9",
            borderRadius: "12px",
            overflow: "hidden",
            background: "#000000",
          }}
        >
          {canPlay && hasMp4 && (
            <video
              controls
              playsInline
              preload="metadata"
              poster={video.thumb}
              className="video-modal-el"
              style={{
                width: "100%",
                height: "100%",
                aspectRatio: "16 / 9",
                border: 0,
                display: "block",
              }}
              onError={() => setMediaError(true)}
            >
              <source src={video.videoUrl} type="video/mp4" />
              Your browser does not support HTML5 video playback.
            </video>
          )}

          {canPlay && hasYouTube && (
            <iframe
              className="video-modal-el"
              width="100%"
              height="100%"
              style={{
                width: "100%",
                height: "100%",
                aspectRatio: "16 / 9",
                border: 0,
                display: "block",
              }}
              src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.youtubeId)}?rel=0&modestbranding=1&playsinline=1`}
              title={video.title}
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
              allowFullScreen
            />
          )}

          {!canPlay && (
            <div className="video-modal-fallback" role="status">
              <img
                src={video.thumb}
                alt={video.alt || video.title}
                className="video-modal-fallback-img"
              />
              <div className="video-modal-fallback-body">
                <strong>
                  {mediaError
                    ? "Unable to play this video right now"
                    : "Match preview video unavailable"}
                </strong>
                <p>
                  {video.statusText || "Match preview coming soon."}
                </p>
                {video.channelUrl && (
                  <a
                    href={video.channelUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-primary-broadcast"
                    style={{ display: "inline-block", marginTop: 12, textDecoration: "none", padding: "8px 14px", fontSize: "0.8rem" }}
                  >
                    Open Official Channel ↗
                  </a>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="video-modal-footer-row">
          {video.description && <p className="video-modal-desc">{video.description}</p>}
          {hasYouTube && video.channelUrl && (
            <a
              href={video.channelUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="kbl-link-btn"
              style={{ whiteSpace: "nowrap" }}
            >
              Watch on YouTube ↗
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
