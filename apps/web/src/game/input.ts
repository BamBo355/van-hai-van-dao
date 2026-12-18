/** Phím + pointer lock. Không giữ React state; vòng lặp game đọc trực tiếp. */
export interface FlightInput {
  keys: Set<string>;
  /** Delta chuột tích lũy từ frame trước, vòng lặp lấy rồi reset. */
  mouseDX: number;
  mouseDY: number;
  locked: boolean;
  dispose: () => void;
}

export function createInput(canvas: HTMLCanvasElement, onLockChange: (locked: boolean) => void): FlightInput {
  const input: FlightInput = {
    keys: new Set(),
    mouseDX: 0,
    mouseDY: 0,
    locked: false,
    dispose: () => undefined,
  };

  const onClick = () => {
    if (document.pointerLockElement !== canvas) void canvas.requestPointerLock();
  };
  const onLock = () => {
    input.locked = document.pointerLockElement === canvas;
    onLockChange(input.locked);
  };
  const onMouseMove = (event: MouseEvent) => {
    if (!input.locked) return;
    input.mouseDX += event.movementX;
    input.mouseDY += event.movementY;
  };
  const onKeyDown = (event: KeyboardEvent) => input.keys.add(event.code);
  const onKeyUp = (event: KeyboardEvent) => input.keys.delete(event.code);
  const onBlur = () => input.keys.clear();

  canvas.addEventListener("click", onClick);
  document.addEventListener("pointerlockchange", onLock);
  document.addEventListener("mousemove", onMouseMove);
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onBlur);

  input.dispose = () => {
    canvas.removeEventListener("click", onClick);
    document.removeEventListener("pointerlockchange", onLock);
    document.removeEventListener("mousemove", onMouseMove);
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    window.removeEventListener("blur", onBlur);
    if (document.pointerLockElement === canvas) document.exitPointerLock();
  };
  return input;
}
