import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { Logo } from '@/components/brand/Logo'
import { Button } from '@/components/ui/Button'

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F6F5F0] px-6 text-center text-[#141413]">
      <Logo size="md" />
      <div className="eyebrow mt-8">404 · Route Not Found</div>
      <h1 className="heading-page mt-3">This sector does not exist.</h1>
      <p className="mt-3 max-w-md text-sm text-[#57534E]">
        The requested URBANTIQ view could not be located. Return to the main
        workspace or citizen reporting portal.
      </p>
      <div className="mt-7 flex gap-3">
        <Link to="/dashboard">
          <Button variant="primary">
            <ArrowLeft className="h-4 w-4" />
            Back to Overview
          </Button>
        </Link>
        <Link to="/">
          <Button variant="secondary">Home</Button>
        </Link>
      </div>
    </div>
  )
}
