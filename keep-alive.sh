#!/bin/bash
while true; do
  # Check if server is running
  if ss -tlnp 2>/dev/null | grep -q ":3000 "; then
    sleep 2
    continue
  fi
  
  # Start server
  cd /home/z/my-project
  NODE_ENV=production nohup node .next/standalone/server.js > /home/z/my-project/dev.log 2>&1 &
  disown
  sleep 1
done
