import { useEffect, useState } from 'react';
import { Check, Copy, Monitor, X } from 'lucide-react';

export interface QrPayload {
  joinUrl: string;
  tvUrl: string;
  qrSvg: string;
  lanAdjusted: boolean;
}

export function useRoomQr(roomCode: string | null) {
  const [data, setData] = useState<QrPayload | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!roomCode) {
      setData(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const origin = encodeURIComponent(window.location.origin);
    fetch(`/api/rooms/${encodeURIComponent(roomCode)}/qr?origin=${origin}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: QrPayload | null) => {
        if (!cancelled && payload) setData(payload);
      })
      .catch(() => {
        // Ignore transient fetch failure
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [roomCode]);

  return { data, loading };
}

interface QrContentProps {
  roomCode: string;
  qr: QrPayload | null;
  compact?: boolean;
}

export function QrContent({ roomCode, qr, compact = false }: QrContentProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!qr) return;
    try {
      await navigator.clipboard.writeText(qr.joinUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback prompt if clipboard unavailable
      window.prompt('Copy join link:', qr.joinUrl);
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: compact ? 10 : 12,
        textAlign: 'center',
      }}
    >
      <div
        className="qr-frame"
        style={compact ? { maxWidth: 195, padding: 10 } : undefined}
      >
        {qr ? (
          <div
            style={{ width: '100%' }}
            dangerouslySetInnerHTML={{ __html: qr.qrSvg }}
          />
        ) : (
          <div
            style={{
              width: 180,
              height: 180,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--ink-muted)',
              fontWeight: 700,
              fontSize: '0.85rem',
            }}
          >
            Generating QR...
          </div>
        )}
      </div>

      <div>
        <div
          style={{
            fontSize: '0.74rem',
            fontWeight: 800,
            textTransform: 'uppercase',
            letterSpacing: '0.1em',
            color: 'var(--ink-muted)',
          }}
        >
          Scan to Join · Room Code
        </div>
        <div
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: compact ? '2rem' : '2.3rem',
            fontWeight: 700,
            letterSpacing: '0.2em',
            color: 'var(--purple-deep)',
            lineHeight: 1.15,
            marginTop: 2,
          }}
        >
          {roomCode}
        </div>
      </div>

      {qr && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 8,
            justifyContent: 'center',
            width: '100%',
          }}
        >
          <button type="button" className="icon-btn" onClick={handleCopy}>
            {copied ? <Check size={15} /> : <Copy size={15} />}
            {copied ? 'Copied Link!' : 'Copy Invite Link'}
          </button>
          <a
            href={qr.tvUrl}
            target="_blank"
            rel="noreferrer"
            className="icon-btn"
            style={{ textDecoration: 'none' }}
          >
            <Monitor size={15} />
            TV Board
          </a>
        </div>
      )}

      {qr?.lanAdjusted && (
        <p
          style={{
            margin: 0,
            fontSize: '0.74rem',
            color: 'var(--ink-soft)',
            background: 'var(--gold-soft)',
            padding: '6px 10px',
            borderRadius: 10,
            fontWeight: 600,
          }}
        >
          Local Wi-Fi mode: QR points to <code>{qr.joinUrl}</code>
        </p>
      )}
    </div>
  );
}

interface QrModalProps {
  roomCode: string;
  qr: QrPayload | null;
  onClose: () => void;
}

export function QrModal({ roomCode, qr, onClose }: QrModalProps) {
  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 12,
          }}
        >
          <h3 className="brand-title" style={{ fontSize: '1.25rem' }}>
            Invite Players
          </h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>
        <QrContent roomCode={roomCode} qr={qr} />
        <p
          style={{
            margin: '12px 0 0',
            fontSize: '0.78rem',
            color: 'var(--ink-muted)',
            textAlign: 'center',
          }}
        >
          Latecomers can scan anytime — they&apos;ll get fresh cartelle immediately!
        </p>
      </div>
    </div>
  );
}
