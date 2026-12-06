const { buildApp } = require('./app.cjs');

const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 3000);
const app = buildApp({ logger: true });

app.listen({ port, host }, (err) => {
  if (err) {
    app.log.error(err);
    process.exit(1);
  }
  console.log(`toolbox server: http://${host}:${port}`);
});
