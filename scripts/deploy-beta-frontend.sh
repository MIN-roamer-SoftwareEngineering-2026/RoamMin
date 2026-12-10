#!/usr/bin/env bash
set -euo pipefail

root=/var/www
releases="$root/roammin-beta-releases"
current="$root/roammin-beta-current"
original="$root/roammin-beta"
host=roammin-beta.119-28-115-209.sslip.io

if (( EUID != 0 )); then
  printf 'Run this on the Beta server using sudo.\n' >&2
  exit 1
fi

swap_link() {
  local destination=$1
  local scratch
  scratch=$(mktemp -d "$root/.roammin-link.XXXXXXXX")
  ln -s -- "$destination" "$scratch/current"
  mv -Tf -- "$scratch/current" "$current"
  rmdir -- "$scratch"
}

switch_release() {
  local next=$1 previous
  previous=$(readlink -f -- "$current" || true)
  if [[ ! -f "$previous/index.html" ]]; then
    previous=$original
  fi
  test -f "$next/index.html"
  swap_link "$next"
  if curl --silent --show-error --fail --max-time 10 \
    --resolve "$host:443:127.0.0.1" "https://$host/" | cmp -s -- - "$next/index.html"; then
    printf 'Active frontend %s\nPrevious frontend %s\n' "$next" "$previous"
  else
    swap_link "$previous"
    printf 'Frontend verification failed. Restored %s.\n' "$previous" >&2
    return 1
  fi
}

if [[ ${1:-} == --rollback && $# -eq 2 ]]; then
  if [[ $2 == original ]]; then
    switch_release "$original"
  elif [[ $2 =~ ^[a-zA-Z0-9][a-zA-Z0-9._-]*$ ]]; then
    switch_release "$releases/$2"
  else
    exit 2
  fi
  exit
fi

if [[ $# -ne 3 || ! $1 =~ ^[a-zA-Z0-9][a-zA-Z0-9._-]*$ || ! $3 =~ ^[a-f0-9]{64}$ ]]; then
  printf 'Usage: %s RELEASE ARCHIVE SHA256 | --rollback RELEASE_OR_original\n' "$0" >&2
  exit 2
fi

candidate="$releases/$1"
archive=$2
expected=$3
install -d -m 0755 "$releases"
test ! -e "$candidate"
stage=$(mktemp -d "$releases/.stage.XXXXXXXX")
trap 'rm -rf -- "$stage"' EXIT

install -m 0600 -- "$archive" "$stage/build.tar.gz"
printf '%s  %s\n' "$expected" "$stage/build.tar.gz" | sha256sum --check --status
mkdir "$stage/site"
tar -xzf "$stage/build.tar.gz" -C "$stage/site" --no-same-owner --no-same-permissions
test -f "$stage/site/index.html"
test -d "$stage/site/assets"
if find "$stage/site" -type l -print -quit | grep -q .; then
  printf 'Unexpected symbolic link in build.\n' >&2
  exit 1
fi

previous=$(readlink -f -- "$current" || true)
if [[ ! -d "$previous/assets" ]]; then
  previous=$original
fi
if [[ -d "$previous/assets" ]]; then
  cp -an -- "$previous/assets/." "$stage/site/assets/"
fi
chmod -R a+rX "$stage/site"
mv -T -- "$stage/site" "$candidate"
switch_release "$candidate"
