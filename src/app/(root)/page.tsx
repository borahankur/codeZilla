import type { Metadata } from "next"
import Header from './_components/Header'
import EditorPanel from './_components/EditorPanel'
import OutputPanel from './_components/OutputPanel'

export const metadata: Metadata = {
    title: "Online Code Editor",
    description: "Write and run code in 10+ languages — JavaScript, Python, C++, Java, Go, Rust and more. No install needed.",
    openGraph: {
        title: "codeZilla — Online Code Editor",
        description: "Write and run code in 10+ languages directly in your browser.",
        url: "/",
    },
}

function Home() {
    return (
        <div className='min-h-screen'>
            <div className='max-w-[1800px] mx-auto p-4'>
                <Header />
                <div className='grid grid-cols-1 lg:grid-cols-2 gap-4'>
                    <EditorPanel />
                    <OutputPanel />
                </div>
            </div>
        </div>
    )
}

export default Home
