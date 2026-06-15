import { useNavigate } from "react-router-dom";
import Button from "../components/ui/Button";
import { Home } from "lucide-react";

const NotFoundPage = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-bg flex items-center justify-center p-6">
      <div className="text-center max-w-sm">
        <p className="font-heading text-8xl font-bold text-primary-light mb-4 select-none">
          404
        </p>
        <h1 className="font-heading text-2xl font-semibold text-ink mb-2">
          Page not found
        </h1>
        <p className="text-sm text-ink-muted mb-8 leading-relaxed">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <Button onClick={() => navigate('/')}>
          <Home size={16} />
          Back to dashboard
        </Button>
      </div>
    </div>
  )
}

export default NotFoundPage;