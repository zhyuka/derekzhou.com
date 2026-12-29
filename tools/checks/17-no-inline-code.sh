#!/usr/bin/env bash
cd build/site
if grep -niE 'style[[:space:]]*=[[:space:]]*"|<style|[[:space:]]on[a-z]+[[:space:]]*=[[:space:]]*"' index.html 404.html work.html; then
  echo "::error::Inline style/handler found — blocked by CSP"
  exit 1
fi
if grep -nE '<script(>|[[:space:]][^>]*>)' index.html 404.html work.html | grep -vE 'src="/|type="application/ld\+json"'; then
  echo "::error::Inline script found — blocked by CSP"
  exit 1
fi
echo "No inline code"
