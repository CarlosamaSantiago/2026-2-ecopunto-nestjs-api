import { User } from '../users/entities/user.entity.js';
import { NotificationsController } from './notifications.controller.js';
import { NotificationsService } from './notifications.service.js';

describe('NotificationsController', () => {
  const service = {
    findMine: vi.fn().mockResolvedValue('mine'),
    countUnread: vi.fn().mockResolvedValue({ unread: 2 }),
    markAllAsRead: vi.fn().mockResolvedValue({ updated: 2 }),
    markAsRead: vi.fn().mockResolvedValue('read'),
  };
  const controller = new NotificationsController(
    service as unknown as NotificationsService,
  );
  const user = { id: 'u1' } as User;

  it('delega cada endpoint al service', async () => {
    const pagination = { page: 1, limit: 10 } as never;
    await expect(controller.findMine(user, pagination)).resolves.toBe('mine');
    expect(service.findMine).toHaveBeenCalledWith(user, pagination);
    await expect(controller.countUnread(user)).resolves.toEqual({ unread: 2 });
    await expect(controller.markAllAsRead(user)).resolves.toEqual({
      updated: 2,
    });
    await expect(controller.markAsRead('n1', user)).resolves.toBe('read');
    expect(service.markAsRead).toHaveBeenCalledWith('n1', user);
  });
});
