#!/bin/bash

SECRET="${HULY_TOKEN_SECRET:-}"

if [ -z "$SECRET" ]; then
  echo "❌Set HULY_TOKEN_SECRET to the value the service uses"
  exit 1
fi

claims=$1 # "claims.json"

#TOKEN=$(echo -n "${SECRET}" | jwt -alg HS256 -key - -sign claims.json)
TOKEN=$(echo -n "${SECRET}" | jwt -alg HS256 -key - -sign ${claims})

echo "$TOKEN"
