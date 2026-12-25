import React, { useEffect, useState } from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import Pdf from 'react-native-pdf';

import { GitHubService } from '../services/GitHubService';

interface PdfViewerProps {
  uri: string;
  style?: StyleProp<ViewStyle>;
  onError?: (message: string) => void;
}

function isGitHubUrl(uri: string): boolean {
  return uri.includes('api.github.com/repos/') || uri.includes('raw.githubusercontent.com');
}

export default function PdfViewer({ uri, style, onError }: PdfViewerProps) {
  const needsToken = isGitHubUrl(uri);
  const [token, setToken] = useState<string | null | undefined>();
  useEffect(() => {
    if (needsToken) void GitHubService.getSessionToken().then(setToken);
  }, [needsToken]);
  if (needsToken && token === undefined) return null;

  const headers: Record<string, string> = {
    Accept: 'application/vnd.github.raw',
    ...(needsToken && token ? { Authorization: `Bearer ${token}` } : {}),
  };

  return (
    <Pdf
      source={{ uri, cache: true, headers }}
      style={style as ViewStyle}
      trustAllCerts={false}
      onError={(error: unknown) => {
        const message = error instanceof Error ? error.message : String(error);
        onError?.(message);
      }}
    />
  );
}
