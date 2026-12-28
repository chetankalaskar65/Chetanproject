# Deployment Guide

## Supabase
Create the project, run the migration, configure authentication URLs and protect the database. Set only public environment values in deployments.

## Web
Run `npm run build` and deploy `dist/` to a static host with SPA fallback routing.

## Android
Set public Supabase values in GitHub Actions, then run the Android APK workflow. Download `k7-android-apk` from Actions.

## Windows
Run the Windows Installer workflow on GitHub Actions. Download artifacts from `k7-windows-installer`.

## Backups
Local backups are JSON exports. A restore must verify integrity, confirm with the operator and create a safety backup before restoration.
