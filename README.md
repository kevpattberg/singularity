# singularity

This repository contains a simple Python project with an example Docker setup.
Python scripts can be placed in the `jobs/` directory and executed on a schedule
via cron inside the Docker container.

## Setup

Python 3.11+ is recommended. Install dependencies:

```bash
pip install -r requirements.txt
```

## Testing

Run tests with `pytest -q`:

```bash
pytest -q
```

## Docker usage

Build the Docker image:

```bash
docker build -t cron-app .
```

Run the container (cron will execute jobs defined in `cronjobs`):

```bash
docker run --rm cron-app
```

Logs from scheduled jobs are written to `/var/log/cron.log` inside the
container.

## Project structure

- `app.py` - simple Python module used in tests
- `jobs/` - directory for scheduled Python scripts
- `cronjobs` - crontab entries for the container
- `docker-entrypoint.sh` - starts cron in the container
- `tests/` - unit tests
