import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { WebViewMessageEvent } from 'react-native-webview';
import { WebView } from 'react-native-webview';

import CodeBlock from './CodeBlock';

export interface MermaidViewProps {
  code: string;
  isDark: boolean;
}

const MERMAID_VERSION = '11.4.0';
const MERMAID_JS_CDN = `https://cdn.jsdelivr.net/npm/mermaid@${MERMAID_VERSION}/dist/mermaid.min.js`;
const INITIAL_HEIGHT = 120;

export function isMermaidLanguage(language: string | undefined): boolean {
  return (language ?? '').trim().toLowerCase() === 'mermaid';
}

function buildHtml(isDark: boolean): string {
  const background = isDark ? '#0f172a' : '#ffffff';

  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
    <style>
      html,body{background:${background};margin:0;padding:0;overflow:hidden}
      #container{padding:8px;box-sizing:border-box;text-align:center}
      #container svg{max-width:100%;height:auto}
    </style>
  </head>
  <body>
    <div id="container"></div>
    <script src="${MERMAID_JS_CDN}"></script>
  </body>
</html>`;
}

function buildInjectedJavaScript(code: string, isDark: boolean): string {
  return `(function(){
function post(payload){window.ReactNativeWebView.postMessage(JSON.stringify(payload));}
var container=document.getElementById('container');
if(!container||!window.mermaid){post({error:'Mermaid is unavailable'});return true;}
try{
  mermaid.initialize({startOnLoad:false,securityLevel:'strict',theme:${JSON.stringify(isDark ? 'dark' : 'default')}});
  mermaid.render('gitnotes-mermaid',${JSON.stringify(code)}).then(function(result){
    container.innerHTML=result.svg;
    post({h:Math.ceil(container.getBoundingClientRect().height)});
  }).catch(function(e){
    post({error:String(e&&e.message?e.message:e)});
  });
}catch(e){
  post({error:String(e&&e.message?e.message:e)});
}
return true;})();`;
}

export type MermaidMessage = { height: number } | { error: string };

export function parseMermaidMessage(data: string): MermaidMessage | null {
  try {
    const parsed = JSON.parse(data);
    if (parsed && typeof parsed === 'object') {
      if (typeof parsed.error === 'string') return { error: parsed.error };
      const height = Number(parsed.h);
      if (Number.isFinite(height) && height > 0) return { height };
    }
  } catch {
    // ignore non-JSON messages
  }
  return null;
}

export default function MermaidView({ code, isDark }: MermaidViewProps) {
  const [height, setHeight] = useState(INITIAL_HEIGHT);
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const renderKey = `${isDark ? 'dark' : 'light'}:${code}`;
  const html = useMemo(() => buildHtml(isDark), [isDark]);
  const injectedJavaScript = useMemo(() => buildInjectedJavaScript(code, isDark), [code, isDark]);

  const handleMessage = useCallback((event: WebViewMessageEvent) => {
    const message = parseMermaidMessage(event.nativeEvent.data);
    if (!message) return;
    if ('error' in message) {
      setFailedSource(renderKey);
      return;
    }
    setHeight(message.height);
  }, [renderKey]);

  if (failedSource === renderKey) {
    return <CodeBlock code={code} language="mermaid" isDark={isDark} />;
  }

  return (
    <View testID="mermaid-view.container" style={[styles.container, { height }]}>
      <WebView
        originWhitelist={['*']}
        source={{ html }}
        injectedJavaScript={injectedJavaScript}
        onMessage={handleMessage}
        javaScriptEnabled
        scrollEnabled={false}
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        automaticallyAdjustContentInsets={false}
        nestedScrollEnabled={false}
        style={styles.webview}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignSelf: 'stretch',
  },
  webview: {
    backgroundColor: 'transparent',
    alignSelf: 'stretch',
  },
});
