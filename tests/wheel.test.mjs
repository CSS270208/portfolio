import test from "node:test";
import assert from "node:assert/strict";
import wheel from "../photo-wheel.js";

const { photoPose, photoStop } = wheel;

test("four stops form a fan and wrap in either direction", () => {
  for (let phase = -4; phase <= 4; phase++) {
    const poses = [0, 1, 2, 3]
      .map((i) => photoPose(i, phase, 4))
      .sort((a, b) => a.position - b.position);
    assert.deepEqual(
      poses.map((p) => p.transform),
      [0, 6, 12, 18].map((a) => "rotate(" + a + "deg)"),
    );
    assert.equal(photoPose((phase + 4) % 4, phase, 4).position, 0);
  }
});

test("a turn only rotates, with the change of depth on the far side", () => {
  let previous = 0;
  for (let frame = 1; frame < 1000; frame++) {
    const pose = photoPose(0, frame / 1000, 4);
    const match = /^rotate\((-?[\d.]+)deg\)$/.exec(pose.transform);
    assert.ok(match);
    const angle = Number(match[1]);
    assert.ok(angle < previous && previous - angle < 2);
    if (frame === 500) assert.ok(angle < -90 && angle > -270);
    assert.equal(pose.position, frame < 500 ? 0 : 3);
    previous = angle;
  }
  assert.ok(Math.abs(previous + 342) < 1);
});

test("dragging snaps to the nearest or next stop and respects direction", () => {
  assert.equal(photoStop(0, 0.04), 0);
  assert.equal(photoStop(0, 0.2), 1);
  assert.equal(photoStop(0, -0.2), -1);
  assert.equal(photoStop(2, 1.7), 4);
});

test("only the looping photo fades through the hidden arc in either direction", () => {
  for (const direction of [1, -1]) {
    const moving = direction === 1 ? 0 : 3;
    const opacity = (t) => photoPose(moving, direction * t, 4).opacity;
    assert.equal(opacity(0), 1);
    assert.ok(opacity(0.07) > 0 && opacity(0.07) < 1);
    assert.equal(opacity(0.5), 0);
    assert.ok(opacity(0.93) > 0 && opacity(0.93) < 1);
    assert.equal(opacity(1), 1);
    for (let i = 0; i < 4; i++) {
      if (i !== moving) assert.equal(photoPose(i, direction * 0.5, 4).opacity, 1);
    }
  }
});
