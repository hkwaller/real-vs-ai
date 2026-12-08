import { useEffect, useState } from 'react'

export default function PairPrompt({ draftId }: { draftId: string }) {
  const [prompt, setPrompt] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    fetch(`/api/pair-prompt/${encodeURIComponent(draftId)}`, { signal: controller.signal })
      .then(response => response.ok ? response.json() : null)
      .then(body => {
        if (typeof body?.prompt === 'string' && !controller.signal.aborted) setPrompt(body.prompt)
      })
      .catch(() => {})
    return () => controller.abort()
  }, [draftId])

  if (!prompt) return null
  return (
    <details className="w-full border-y border-current py-2">
      <summary className="type-label cursor-pointer">Generation prompt</summary>
      <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed">{prompt}</p>
    </details>
  )
}
