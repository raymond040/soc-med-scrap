#!/usr/bin/env node
// YouTube browser lane: same operating model as XHS lean-hourly-1 / Threads browser lane.
// Commands: preflight | begin | pace | extractor | checkpoint <raw.json> | block <category> | translation-plan | finalize [translations.json] | status
// Procedure: packages/core/docs/BROWSER_LANE.md. Outputs: platforms/youtube-live/ (override with YOUTUBE_PULSE_ROOT).
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createBrowserLane,runBrowserLaneCli} from '../../../packages/core/scripts/browser-lane.mjs';
export const PROJECT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
export const DEFAULT_ROOT=process.env.YOUTUBE_PULSE_ROOT?path.resolve(process.env.YOUTUBE_PULSE_ROOT):path.resolve(PROJECT,'../youtube-live');
export const lane=(opts={})=>createBrowserLane({platform:'youtube',project:PROJECT,root:DEFAULT_ROOT,...opts});
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))runBrowserLaneCli(lane(),DEFAULT_ROOT);
