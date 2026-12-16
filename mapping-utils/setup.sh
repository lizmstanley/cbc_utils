if ! [[ "${BASH_SOURCE[0]}" != "$0" ]]; then
  echo "This script must be sourced, not executed directly."
  echo "Run 'source setup.sh' instead."
  exit 1
fi

if ! command -v pyenv >/dev/null 2>&1; then
  echo "pyenv not found, installing..."
  curl -fsSL https://pyenv.run | bash
fi
python_wanted="$(cat .python-version)"
pyenv install --skip-existing "$python_wanted" || return 1
python_bin="$(pyenv prefix "$python_wanted")/bin/python"
python_version="$("$python_bin" --version)"
if [ -e .venv ] && [ "$(.venv/bin/python --version 2>/dev/null)" != "$python_version" ]; then
  echo "Rebuilding .venv for $python_version"
  rm -rf ./.venv
fi
"$python_bin" -m venv ./.venv && source ./.venv/bin/activate || return 1
# Matches the Poetry version that wrote poetry.lock.
pip install --quiet 'poetry==2.5.3' || return 1
poetry install || return 1
if ! [ -f .env ]; then
  echo ".env file not found, copying sample.env to .env"
  cp sample.env .env
fi
