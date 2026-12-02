import { useEffect, useState, type CSSProperties, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '@/api/client';
import { useAuth } from '@/auth/AuthContext';
import {
  type Room,
  type RoomVisibility,
  type SupportedLanguage,
} from '@/types/room';
import { RUNTIMES, getRuntimeById } from '@/types/runtime';
import { theme } from '@/styles/theme';

export function DashboardPage(): JSX.Element {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [language, setLanguage] = useState<SupportedLanguage>('javascript');
  const [visibility, setVisibility] = useState<RoomVisibility>('link-edit');

  useEffect(() => {
    let cancelled = false;
    api
      .listRooms()
      .then((list) => {
        if (!cancelled) setRooms(list);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load rooms');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleCreate = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setCreating(true);
    setError(null);
    try {
      const room = await api.createRoom({
        name: name.trim() || undefined,
        language,
        visibility,
      });
      navigate(`/rooms/${room.id}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create room');
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteRoom = async (room: Room): Promise<void> => {
    if (!room.canDelete) return;
    const confirmed = window.confirm(
      `Delete "${room.name}"? Snapshots and the live project are removed.`,
    );
    if (!confirmed) return;
    setDeletingId(room.id);
    setError(null); // Clear any previous errors
    try {
      await api.deleteRoom(room.id);
      setRooms((list) => list.filter((item) => item.id !== room.id));
      // Successfully deleted, error stays null
    } catch (err: unknown) {
      console.error('Delete room error:', err);
      if (err instanceof Error) {
        setError(`Failed to delete "${room.name}": ${err.message}`);
      } else {
        setError(`Failed to delete "${room.name}". Please try again.`);
      }
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <main
      style={{
        maxWidth: 720,
        margin: '0 auto',
        padding: '32px 24px',
        color: theme.text.primary,
        fontFamily: 'system-ui, sans-serif',
        minHeight: '100vh',
        background: theme.bg.primary,
      }}
    >
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 8,
        }}
      >
        <h1 style={{ margin: 0, color: theme.colors.acidLime }}>MultiCoder</h1>
        {user && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {user.avatarUrl && (
              <img
                src={user.avatarUrl}
                alt=""
                width={32}
                height={32}
                style={{ borderRadius: '50%', border: `2px solid ${theme.colors.acidLime}` }}
              />
            )}
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 13 }}>{user.displayName}</div>
              <div style={{ fontSize: 11, opacity: 0.6 }}>@{user.username}</div>
            </div>
            <button
              type="button"
              onClick={() => void logout()}
              style={{
                background: 'transparent',
                color: theme.text.secondary,
                border: `1px solid ${theme.border.subtle}`,
                borderRadius: 6,
                padding: '4px 10px',
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              Sign out
            </button>
          </div>
        )}
      </header>
      <p style={{ opacity: 0.8 }}>Create a room, share the link, and code together in real time.</p>

      <section style={cardStyle}>
        <h2 style={{ marginTop: 0 }}>Start a new room</h2>
        <form onSubmit={handleCreate} style={{ display: 'grid', gap: 12 }}>
          <label style={{ display: 'grid', gap: 4 }}>
            <span>Room Name (optional)</span>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. My Awesome Project"
              style={inputStyle}
              maxLength={120}
            />
          </label>
          <label style={{ display: 'grid', gap: 4 }}>
            <span>Runtime</span>
            <select
              value={language}
              onChange={(event) => setLanguage(event.target.value as SupportedLanguage)}
              style={inputStyle}
            >
              {RUNTIMES.map((runtime) => (
                <option key={runtime.id} value={runtime.id}>
                  {runtime.icon} {runtime.name}
                </option>
              ))}
            </select>
            <span style={{ fontSize: 12, opacity: 0.7 }}>
              {getRuntimeById(language).description}. Run uses this runtime for the entry file.
            </span>
          </label>
          <label style={{ display: 'grid', gap: 4 }}>
            <span>Who can access this room</span>
            <select
              value={visibility}
              onChange={(event) => setVisibility(event.target.value as RoomVisibility)}
              style={inputStyle}
            >
              <option value="link-edit">Anyone with the link can edit</option>
              <option value="link-view">Anyone with the link can view (read-only)</option>
              <option value="private">Private — only you and invited editors</option>
            </select>
          </label>
          <button type="submit" disabled={creating} style={buttonStyle}>
            {creating ? 'Creating…' : 'Create room'}
          </button>
        </form>
      </section>

      <section style={cardStyle}>
        <h2 style={{ marginTop: 0 }}>Your rooms</h2>
        {loading && <p>Loading…</p>}
        {error && (
          <div style={{ 
            padding: '12px', 
            background: theme.bg.tertiary, 
            border: `1px solid ${theme.error}`, 
            borderRadius: 6,
            marginBottom: 16,
            color: theme.error,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}>
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              style={{
                background: 'transparent',
                border: 'none',
                color: theme.error,
                cursor: 'pointer',
                fontSize: 18,
                padding: '0 4px',
                lineHeight: 1,
              }}
              aria-label="Dismiss error"
            >
              ×
            </button>
          </div>
        )}
        {!loading && rooms.length === 0 && !error && (
          <p style={{ opacity: 0.7 }}>No rooms yet — create one above.</p>
        )}
        <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 8 }}>
          {rooms.map((room) => (
            <li
              key={room.id}
              style={{
                background: theme.bg.primary,
                border: `1px solid ${theme.border.default}`,
                borderRadius: 6,
                padding: '12px 14px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div>
                <div style={{ fontWeight: 600 }}>{room.name}</div>
                <div style={{ fontSize: 12, opacity: 0.7 }}>
                  {getRuntimeById(room.language).name} · {room.visibility}
                  {room.isEditor && !room.isOwner ? ' · editor' : ''}
                  {' · created '}
                  {new Date(room.createdAt).toLocaleString()}
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                {room.canDelete && (
                  <button
                    type="button"
                    disabled={deletingId === room.id}
                    onClick={() => void handleDeleteRoom(room)}
                    style={{
                      background: 'transparent',
                      color: theme.error,
                      border: `1px solid ${theme.error}`,
                      borderRadius: 6,
                      padding: '4px 8px',
                      fontSize: 12,
                      cursor: deletingId === room.id ? 'wait' : 'pointer',
                    }}
                  >
                    {deletingId === room.id ? 'Deleting…' : 'Delete'}
                  </button>
                )}
                <Link to={`/rooms/${room.id}`} style={{ color: theme.colors.acidLime, fontWeight: 600, textDecoration: 'none' }}>
                  Open →
                </Link>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

const cardStyle: CSSProperties = {
  background: theme.bg.secondary,
  border: `1px solid ${theme.border.default}`,
  borderRadius: 8,
  padding: 20,
  marginTop: 24,
};

const inputStyle: CSSProperties = {
  background: theme.bg.primary,
  color: theme.text.primary,
  border: `1px solid ${theme.border.subtle}`,
  borderRadius: 6,
  padding: '8px 10px',
  fontSize: 14,
};

const buttonStyle: CSSProperties = {
  background: theme.colors.electricBlue,
  color: 'white',
  border: 'none',
  borderRadius: 6,
  padding: '10px 14px',
  fontSize: 14,
  fontWeight: 600,
  cursor: 'pointer',
  justifySelf: 'start',
};
