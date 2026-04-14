#!/bin/bash
cd /root/.openclaw/workspace/SuperHand/web
exec node -e "
process.env.HOSTNAME = '0.0.0.0';
process.env.PORT = '3001';
const { startServer } = require('next/dist/server/lib/start-server');
startServer({ dir: '.', hostname: '0.0.0.0', port: 3001 }).catch(e => { console.error(e); process.exit(1); });
"
