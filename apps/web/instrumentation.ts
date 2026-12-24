export const register = async () => {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    (await import('./lib/env')).env();
    (await import('./lib/jobs')).startJobs();
  }
};
