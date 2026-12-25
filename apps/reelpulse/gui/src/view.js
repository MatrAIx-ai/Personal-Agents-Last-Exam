// Declarative renderer contract for ReelPulse Creator Studio (pale.gui.v1).
export function describeSurface() {
  return {
    app: 'reelpulse',
    routes: ['/', '/posts/:id', '/planner', '/sponsors', '/insights', '/circles'],
  };
}
