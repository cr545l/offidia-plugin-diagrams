// What src/30-excalidraw.js gets from the packed Excalidraw (see vendor.mjs)
import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { Excalidraw, exportToSvg, loadFromBlob, hashElementsVersion } from '@excalidraw/excalidraw'

globalThis.ExcalidrawKit = { createElement, createRoot, Excalidraw, exportToSvg, loadFromBlob, hashElementsVersion }
