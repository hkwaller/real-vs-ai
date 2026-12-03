import { redirect } from 'next/navigation'

// Sign in and sign up share one email-code form on /sign-in.
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = new URLSearchParams()
  for (const [k, v] of Object.entries(await searchParams)) for (const x of [v].flat()) if (x !== undefined) params.append(k, x)
  const qs = params.toString()
  redirect(`/sign-in${qs ? `?${qs}` : ''}`)
}
