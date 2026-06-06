export const pullTabGeometry = {
  card: {
    closedTop: 420,
    height: 360,
    left: 252,
    openTop: 188,
    width: 216,
  },
  lid: {
    closedTop: 310,
    height: 138,
    left: 128,
    openTop: 20,
    width: 464,
  },
  pocket: {
    height: 330,
    left: 128,
    top: 430,
    width: 464,
  },
  revealTrack: {
    height: 610,
    top: 130,
  },
  stage: {
    height: 960,
    width: 720,
  },
} as const;

export const pullTabMotion = {
  dragDistance: 300,
  initialProgress: 0,
  keyboardStep: 0.12,
  openProgress: 1,
  snapOpenThreshold: 0.58,
  toggleOpenThreshold: 0.56,
} as const;
