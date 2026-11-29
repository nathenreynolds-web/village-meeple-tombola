import { FormEvent, useState } from 'react';
import { ArrowRight, Crown, RotateCcw, Sparkles, Users } from 'lucide-react';
import type { SavedSession } from '../lib/session';
import { FundraiserBanner, VillageMeepleCrest } from '../components/BrandMark';

interface HomeViewProps {
  savedSession: SavedSession | null;
  creating: boolean;
  onHostGame: () => void;
  onJoinCode: (code: string) => void;
  onResumeSession: (session: SavedSession) => void;
  onDismissSaved: () => void;
}

export function HomeView({
  savedSession,
  creating,
  onHostGame,
  onJoinCode,
  onResumeSession,
  onDismissSaved,
}: HomeViewProps) {
  const [code, setCode] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = code.trim().toUpperCase();
    if (cleaned.length >= 4) {
      onJoinCode(cleaned);
    }
  };

  return (
    <div className="app-shell" style={{ justifyContent: 'center', paddingTop: 18 }}>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: 6,
          marginBottom: 2,
        }}
      >
        <VillageMeepleCrest size={76} />

        <div
          style={{
            fontSize: '0.72rem',
            fontWeight: 800,
            letterSpacing: '0.14em',
            textTransform: 'uppercase',
            color: 'var(--gold-deep)',
          }}
        >
          Village Meeple Board Game Café · Springfield, MO
        </div>

        <h1
          className="brand-title"
          style={{ fontSize: '2.35rem', lineHeight: 1.02, marginTop: 2 }}
        >
          Tombola Night
        </h1>
        <p
          style={{
            margin: '2px auto 0',
            maxWidth: 360,
            fontSize: '0.9rem',
            color: 'var(--ink-soft)',
            fontWeight: 600,
          }}
        >
          Classic Italian 1–90 Tombola with{' '}
          <em style={{ fontFamily: 'var(--font-serif)', color: 'var(--purple-deep)' }}>
            La Smorfia Napoletana
          </em>{' '}
          callouts — right from your phone.
        </p>
      </div>

      <FundraiserBanner />

      {savedSession && (
        <div
          className="surface-card"
          style={{
            background: 'var(--bgca-soft)',
            borderColor: 'var(--bgca-blue)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <div>
            <div style={{ fontWeight: 800, fontSize: '0.92rem', color: 'var(--bgca-deep)' }}>
              Active Room {savedSession.roomCode}
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--ink-soft)', fontWeight: 600 }}>
              {savedSession.role === 'host'
                ? 'Resume as Host (Il Bancario)'
                : `Rejoin as ${savedSession.playerName || 'Player'}`}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="icon-btn bgca"
              onClick={() => onResumeSession(savedSession)}
            >
              <RotateCcw size={14} />
              Rejoin
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={onDismissSaved}
              style={{ padding: '6px 9px' }}
              aria-label="Dismiss saved session"
            >
              ×
            </button>
          </div>
        </div>
      )}

      <div
        className="surface-card accent-purple"
        style={{ display: 'flex', flexDirection: 'column', gap: 11 }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              background: 'var(--purple-soft)',
              color: 'var(--purple-royal)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Crown size={21} />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 800 }}>
              Host a Game
            </h2>
            <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--ink-soft)' }}>
              Flash your QR code, draw tiles, and read the Smorfia aloud.
            </p>
          </div>
        </div>
        <button
          type="button"
          className="btn-primary"
          disabled={creating}
          onClick={onHostGame}
        >
          <Sparkles size={18} />
          {creating ? 'Setting Up the Table...' : 'Host Game (Il Bancario)'}
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        className="surface-card"
        style={{ display: 'flex', flexDirection: 'column', gap: 11 }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              background: 'var(--bgca-soft)',
              color: 'var(--bgca-blue)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Users size={21} />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 800 }}>
              Join with Room Code
            </h2>
            <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--ink-soft)' }}>
              Or scan the QR code at the table or on the café TV!
            </p>
          </div>
        </div>

        <input
          type="text"
          className="text-input code-input"
          placeholder="ABCD"
          maxLength={6}
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          value={code}
          onChange={(e) =>
            setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
          }
        />

        <button
          type="submit"
          className="btn-bgca"
          disabled={code.trim().length < 4}
        >
          Join Table
          <ArrowRight size={18} />
        </button>
      </form>

      <div
        style={{
          textAlign: 'center',
          fontSize: '0.74rem',
          fontWeight: 700,
          color: 'var(--ink-muted)',
        }}
      >
        Ambo · Terno · Quaterna · Cinquina · Tombola!
      </div>
    </div>
  );
}
