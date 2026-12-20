import type { PresenceUpdate } from "@van-hai/shared";

/**
 * Gửi presence có nén thay đổi nhỏ (TASK-010), chỉ ghi nhận đã gửi khi
 * gói thật sự vào được room (TASK-015).
 *
 * Trước đây `lastSent` được ghi ngay cả khi room chưa join xong nên gói
 * bị bỏ: đường QA `?debug=herb|landed|meditate` đặt vị trí trước khi
 * join, server giữ vị trí cũ và thao tác gần cây/NPC bị từ chối tới khi
 * người chơi nhích ≥0,05m. Giờ callback gửi trả `false` khi chưa có
 * room, `lastSent` giữ nguyên nên nhịp kế tiếp tự gửi lại vị trí hiện tại.
 */
export class PresenceSender {
  private lastSent: PresenceUpdate | null = null;

  /**
   * Thử gửi một cập nhật. `deliver` trả true khi gói đã vào room.
   * Trả true khi gói đã gửi, false khi bị nén (không đổi đáng kể)
   * hoặc chưa gửi được (sẽ thử lại ở nhịp sau).
   */
  offer(update: PresenceUpdate, deliver: (update: PresenceUpdate) => boolean): boolean {
    const changed =
      !this.lastSent ||
      Math.hypot(update.x - this.lastSent.x, update.y - this.lastSent.y, update.z - this.lastSent.z) > 0.05 ||
      Math.abs(update.yaw - this.lastSent.yaw) > 0.01 ||
      update.mode !== this.lastSent.mode;
    if (!changed) return false;
    if (!deliver(update)) return false;
    this.lastSent = update;
    return true;
  }
}
