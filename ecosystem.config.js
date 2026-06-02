module.exports = {
  apps: [
    {
      name: 'ai-radar',
      script: 'node_modules/.bin/next',
      args: 'start',
      instances: 1,           // Single instance — node-cron must not run in multiple processes
      exec_mode: 'fork',
      cwd: './',
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
      },
      // Restart on crash, but not in a tight loop
      max_restarts: 10,
      min_uptime: '10s',
      restart_delay: 5000,
      // Log
      out_file: './logs/out.log',
      error_file: './logs/err.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      merge_logs: true,
    },
  ],
}
