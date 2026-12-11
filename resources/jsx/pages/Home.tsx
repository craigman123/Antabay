import { Head } from '@inertiajs/react';

export default function Home({ appName }: { appName: string }) {
    return (
        <>
            <Head title="Home" />
            <main className="page">
                <h1>{appName}</h1>
                <p>React + TypeScript is running.</p>
            </main>
        </>
    );
}