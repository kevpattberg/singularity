#!/bin/sh
# start cron in foreground
cron && tail -f /var/log/cron.log

