// نقطة دخول Vercel: نفس تطبيق Express، بس كـ serverless function
const app = require('../server');
const db = require('../db');

module.exports = async (req, res) => {
  await db.ready();
  return app(req, res);
};
