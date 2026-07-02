import ProfileHeaderSkeleton from "./_components/ProfileHeaderSkeleton";

export default function Loading() {
    return (
        <div className="min-h-screen bg-[#0a0a0f]">
            <div className="max-w-7xl mx-auto px-4 py-12">
                <ProfileHeaderSkeleton />
            </div>
        </div>
    );
}
