import { describe, expect, it } from 'vitest';
import { canEditRoom, canReadRoom, withAccess } from '@/rooms/access.js';
import type { Room } from '@/rooms/types.js';

const room = (overrides: Partial<Room> = {}): Room => ({
  id: 'r1',
  name: 'Room',
  language: 'javascript',
  visibility: 'link-edit',
  ownerId: 'owner',
  github: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  ...overrides,
});

const owner = { userId: 'owner', isEditor: true };
const invited = { userId: 'guest', isEditor: true };
const signedIn = { userId: 'stranger', isEditor: false };
const anonymous = { userId: null, isEditor: false };

describe('room visibility', () => {
  it('keeps a private room to the owner and invited editors', () => {
    const priv = room({ visibility: 'private' });
    expect(canReadRoom(priv, owner)).toBe(true);
    expect(canReadRoom(priv, invited)).toBe(true);
    expect(canReadRoom(priv, signedIn)).toBe(false);
    expect(canReadRoom(priv, anonymous)).toBe(false);
  });

  it('lets anyone read a link-view room but only editors write to it', () => {
    const view = room({ visibility: 'link-view' });
    expect(canReadRoom(view, anonymous)).toBe(true);
    expect(canEditRoom(view, signedIn)).toBe(false);
    expect(canEditRoom(view, invited)).toBe(true);
  });

  it('lets any signed-in user edit a link-edit room, but never anonymous', () => {
    expect(canEditRoom(room(), signedIn)).toBe(true);
    expect(canEditRoom(room(), anonymous)).toBe(false);
  });
});

describe('access reported to the client', () => {
  it('marks the owner as the only one who may delete', () => {
    expect(withAccess(room(), owner)).toMatchObject({
      isOwner: true,
      canDelete: true,
      canEdit: true,
    });
    expect(withAccess(room(), invited)).toMatchObject({
      isOwner: false,
      canDelete: false,
      canEdit: true,
    });
  });

  it('gives an anonymous visitor read-only access to a link room', () => {
    expect(withAccess(room({ visibility: 'link-view' }), anonymous)).toMatchObject({
      canEdit: false,
      isOwner: false,
      isEditor: false,
    });
  });
});
