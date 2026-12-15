import CodeMirror from "@uiw/react-codemirror";
import { cpp } from "@codemirror/lang-cpp";
import { java } from "@codemirror/lang-java";
import { python } from "@codemirror/lang-python";
import { useMemo } from "react";

import { useTheme } from "@/lib/theme";

interface CodeEditorProps {
  value: string;
  languageId: number;
  onChange: (value: string) => void;
  height?: string;
}

function languageExtension(languageId: number) {
  if (languageId === 62) return java();
  if (languageId === 71) return python();
  return cpp();
}

export function CodeEditor({ value, languageId, onChange, height = "420px" }: CodeEditorProps) {
  const { theme } = useTheme();
  const extensions = useMemo(() => [languageExtension(languageId)], [languageId]);
  return (
    <div data-testid="code-editor" className="overflow-hidden rounded-md border">
      <CodeMirror value={value} height={height} theme={theme} extensions={extensions} onChange={onChange} />
    </div>
  );
}
