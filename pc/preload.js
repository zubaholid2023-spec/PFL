'use strict';
require('electron').contextBridge.exposeInMainWorld('Desktop', { platform: process.platform });
