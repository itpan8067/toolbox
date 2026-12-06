module.exports = async function healthRoutes(app) {
  app.get('/', async () => ({ status: 'ok', service: 'toolbox' }));
};
