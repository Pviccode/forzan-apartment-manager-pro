import { href } from "react-router-dom";

export const GithubIcon = ({ size = 13 }) =>  {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="currentColor"
    >
      <path fill="currentColor" d="M12 .5C5.65.5.5 5.65.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.56v-2.17c-3.2.7-3.88-1.38-3.88-1.38-.52-1.3-1.27-1.65-1.27-1.65-1.04-.71.08-.7.08-.7 1.15.08 1.75 1.18 1.75 1.18 1.02 1.74 2.67 1.24 3.32.95.1-.74.4-1.24.72-1.52-2.55-.29-5.24-1.27-5.24-5.67 0-1.25.45-2.28 1.18-3.08-.12-.29-.51-1.46.11-3.05 0 0 .97-.31 3.19 1.18a11 11 0 0 1 5.8 0c2.22-1.49 3.19-1.18 3.19-1.18.62 1.59.23 2.76.11 3.05.73.8 1.18 1.83 1.18 3.08 0 4.41-2.69 5.38-5.25 5.66.41.35.77 1.05.77 2.12v3.15c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z"/>
    </svg>
  );
}

export const TwitterIcon = ({ size = 13 }) =>  {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="currentColor"
    >
      <path fill="currentColor" d="M18.901 1.153h3.68l-8.04 9.19L24 22.847h-7.406l-5.8-7.584-6.64 7.584H.474l8.6-9.83L0 1.153h7.594l5.243 6.932zm-1.293 19.49h2.039L6.486 3.24H4.298z"/>
    </svg>
  );
}

const Footer = ({ variant = 'app' }) => {
  const year = new Date().getFullYear();

  const links = [
    { label: 'GitHub', icon: GithubIcon, href: 'https://github.com/Pviccode' },
    { label: 'Twitter', icon: TwitterIcon, href: '' },
  ];

  if (variant === 'login') {
    return (
      <footer className="w-full pt-4 mt-2 border-t border-line flex flex-col items-center gap-2">
        <p className="text-xs text-ink-muted text-center">
          Built by{' '}
          <span className="text-primary font-medium">Njoku Nnabugwu Victory</span>{' '}
          &copy; {year}
        </p>
        <div className="flex items-center gap-5">
          {links.map(({ label, icon: Icon, href }) => (
            <a
              key={label}
              href={href || '#'}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-xs text-ink-muted hover:text-primary transition-colors"
            >
              <Icon size={13} />
              {label}
            </a>
          ))}
        </div>
      </footer>
    );
  }

  return (
    <footer 
      className="flex items-center justify-between flex-wrap gap-4
      px-6 py-4 mt-auto bg-bg-card border-t border-line"
    >
      <p className="text-xs text-ink-muted">
        Built by{' '}
        <span className="text-primary font-medium">Njoku Nnabugwu Victory</span>{' '}
        &copy; {year}
      </p>
      <div className="flex items-center gap-5">
        {links.map(({ label, icon: Icon, href }) => (
          <a
            key={label}
            href={href || '#'}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 text-xs text-ink-muted hover:text-primary transition-colors"
          >
            <Icon size={13} />
            {label}
          </a>
        ))}
      </div>
    </footer>
  );
}

export default Footer;