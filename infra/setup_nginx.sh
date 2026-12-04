#!/bin/bash
set -e

REPO_DIR="$(cd "$(dirname "$0")/.." && pwd)"
CLIENT_DOMAIN="${CLIENT_DOMAIN:-geo-estate.example.com}"
ADMIN_DOMAIN="${ADMIN_DOMAIN:-geo-estate-admin.example.com}"

echo "=== 1. Copying Nginx Configurations ==="
sudo cp "$REPO_DIR/infra/nginx/geo-estate.conf" /etc/nginx/sites-available/geo-estate
sudo cp "$REPO_DIR/infra/nginx/geo-estate-admin.conf" /etc/nginx/sites-available/geo-estate-admin

echo "=== 2. Enabling Sites in Nginx ==="
sudo ln -sf /etc/nginx/sites-available/geo-estate /etc/nginx/sites-enabled/
sudo ln -sf /etc/nginx/sites-available/geo-estate-admin /etc/nginx/sites-enabled/

echo "=== 3. Testing Nginx Syntax ==="
sudo nginx -t

echo "=== 4. Reloading Nginx Service ==="
sudo systemctl reload nginx

echo "=== 5. Requesting SSL Certificates via Certbot ==="
sudo certbot --nginx -d "$CLIENT_DOMAIN" -d "$ADMIN_DOMAIN"

echo "=== Setup Nginx & SSL Completed! ==="
