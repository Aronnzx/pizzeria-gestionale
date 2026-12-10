import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Il frontend inoltra /api/* al backend Express: per il browser è tutto lo stesso dominio,
// quindi il cookie httpOnly del login funziona anche con frontend e backend su host diversi.
const backend = (process.env.BACKEND_URL || 'http://localhost:4000').replace(/\/$/, '');

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  outputFileTracingRoot: path.dirname(fileURLToPath(import.meta.url)),
  // permette di provare l'app in sviluppo dal telefono (rete locale o link temporaneo)
  allowedDevOrigins: ['*.trycloudflare.com', '*.loca.lt', '192.168.*.*', '10.*.*.*'],
  // indirizzi brevi per l'area del personale
  async redirects() {
    return [
      { source: '/personale', destination: '/login', permanent: false },
      { source: '/staff', destination: '/login', permanent: false },
    ];
  },
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${backend}/:path*` }];
  },
};

export default nextConfig;
