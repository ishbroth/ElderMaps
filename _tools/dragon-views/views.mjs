// The straight-on views the painter paints over, and how each lies on the model: across = u along `right`, up = t along `upward` (model units).
export const VIEWS = {
  side: { px: [1792, 1008], right: [0, 0, 1], upward: [0, 1, 0], u: [-0.52, 0.54], t: [-0.277, 0.319] },
  top: { px: [1792, 1008], right: [0, 0, 1], upward: [1, 0, 0], u: [-0.50, 0.54], t: [-0.2925, 0.2925] },
  belly: { px: [1792, 1008], right: [0, 0, 1], upward: [-1, 0, 0], u: [-0.50, 0.54], t: [-0.2925, 0.2925] },
  head: { px: [1200, 896], right: [0, 0, 1], upward: [0, 1, 0], u: [0.255, 0.515], t: [0.108, 0.302] },
  wing: { px: [1024, 1024], right: [1, 0, 0], upward: [0, 0, 1], u: [0.02, 0.56], t: [-0.265, 0.275], wings: true },
};
