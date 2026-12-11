import { routes } from './app.routes';

describe('page layout routes', () => {
  it('uses the wide layout for planning pages and allocation fragments', () => {
    const widePaths = routes.filter((route) => route.data?.['layout'] === 'wide').map((route) => route.path);

    expect(widePaths).toEqual([
      'tournament/:tournamentId/draw-planning',
      'tournament/:tournamentId/referee-planning',
      'tournament/:tournamentId/allocation/:tournamentAllocationId/fragment/:fragmentAllocationId',
    ]);
  });
});
