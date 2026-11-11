// Eseguito prima di ogni file di test: usa il database di test, mai quello vero
require('dotenv').config();
process.env.DATABASE_URL = process.env.DATABASE_URL_TEST || process.env.DATABASE_URL;
process.env.JWT_SECRET = process.env.JWT_SECRET || 'segreto-di-test-lungo-abbastanza';
process.env.LOGIN_RATE_LIMIT = '1000';
process.env.NODE_ENV = 'test';
