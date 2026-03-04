import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'

export default async function LoginPage(props: { searchParams: Promise<{ error?: string, message?: string, mode?: string }> }) {
    const searchParams = await props.searchParams;
    const isSignUp = searchParams.mode === 'signup';

    const login = async (formData: FormData) => {
        'use server'

        const email = formData.get('email') as string
        const password = formData.get('password') as string
        const supabase = await createClient()

        const { error } = await supabase.auth.signInWithPassword({
            email,
            password,
        })

        if (error) {
            redirect('/login?error=' + encodeURIComponent(error.message))
        }

        redirect('/')
    }

    const signup = async (formData: FormData) => {
        'use server'

        const email = formData.get('email') as string
        const password = formData.get('password') as string
        const name = formData.get('name') as string
        const supabase = await createClient()

        const headersList = await require('next/headers').headers()
        const origin = headersList.get('origin') || headersList.get('host') || 'http://localhost:3000'

        // if origin doesn't include http/https (like when using host), prepend it
        const baseUrl = origin.startsWith('http') ? origin : `https://${origin}`

        const { error } = await supabase.auth.signUp({
            email,
            password,
            options: {
                data: {
                    full_name: name,
                },
                emailRedirectTo: `${baseUrl}/auth/callback`,
            }
        })

        if (error) {
            redirect('/login?mode=signup&error=' + encodeURIComponent(error.message))
        }

        redirect('/login?message=' + encodeURIComponent('Check your email to continue sign in process, or simply sign in if auto-confirm is enabled.'))
    }

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8 dark:bg-gray-900">
            <div className="sm:mx-auto sm:w-full sm:max-w-md">
                <h2 className="mt-6 text-center text-3xl font-extrabold text-gray-900 dark:text-white">
                    {isSignUp ? 'Create an account' : 'Sign in to your account'}
                </h2>
                <p className="mt-2 text-center text-sm text-gray-600 dark:text-gray-400">
                    {isSignUp ? (
                        <>Already have an account? <Link href="/login" className="text-primary hover:text-primary-light font-medium cursor-pointer">Sign in</Link></>
                    ) : (
                        <>Don't have an account? <Link href="/login?mode=signup" className="text-primary hover:text-primary-light font-medium cursor-pointer">Sign up</Link></>
                    )}
                </p>
            </div>

            <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
                <div className="bg-white py-8 px-4 shadow sm:rounded-lg sm:px-10 dark:bg-gray-800">
                    <form className="space-y-6" action={isSignUp ? signup : login}>
                        {searchParams.error && (
                            <div className="p-3 bg-red-50 text-red-600 text-sm rounded-md border border-red-200 dark:bg-red-900/30 dark:border-red-900/50 dark:text-red-400 text-center">
                                {searchParams.error}
                            </div>
                        )}
                        {searchParams.message && (
                            <div className="p-3 bg-green-50 text-green-600 text-sm rounded-md border border-green-200 dark:bg-green-900/30 dark:border-green-900/50 dark:text-green-400 text-center">
                                {searchParams.message}
                            </div>
                        )}

                        {isSignUp && (
                            <div>
                                <label htmlFor="name" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                                    Full Name
                                </label>
                                <div className="mt-1">
                                    <input
                                        id="name"
                                        name="name"
                                        type="text"
                                        autoComplete="name"
                                        required
                                        className="appearance-none block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-primary focus:border-primary sm:text-sm dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                                    />
                                </div>
                            </div>
                        )}

                        <div>
                            <label htmlFor="email" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                                Email address
                            </label>
                            <div className="mt-1">
                                <input
                                    id="email"
                                    name="email"
                                    type="email"
                                    autoComplete="email"
                                    required
                                    className="appearance-none block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-primary focus:border-primary sm:text-sm dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                                />
                            </div>
                        </div>

                        <div>
                            <label htmlFor="password" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                                Password
                            </label>
                            <div className="mt-1">
                                <input
                                    id="password"
                                    name="password"
                                    type="password"
                                    autoComplete="current-password"
                                    required
                                    className="appearance-none block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-primary focus:border-primary sm:text-sm dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                                />
                            </div>
                        </div>

                        <div>
                            <button
                                type="submit"
                                className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-primary hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary transition-colors cursor-pointer"
                            >
                                {isSignUp ? 'Sign up' : 'Sign in'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    )
}
