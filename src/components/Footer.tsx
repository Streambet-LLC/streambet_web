import { Link } from 'react-router-dom';
import { Instagram, Twitter, Gamepad2, Video, Youtube, MessageCircle } from 'lucide-react';
import { FaDiscord, FaTiktok } from 'react-icons/fa';

export const Footer = () => {
  return (
    <footer className="bg-background mt-auto pt-16">
      <div className="container py-8 px-4 border-t border-border">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Company Info */}
          <div className="space-y-4">
            <img src="/collectiq-mark.png" alt="collectIQ" className="mb-8 h-8 w-auto" />
            {/* <p className="text-sm text-muted-foreground">
              Live picks for games created on the Internet.
            </p> */}
          </div>

          {/* Legal Links */}
          <div className="space-y-4">
            <h3 className="text-lg font-bold">Legal</h3>
            <ul className="space-y-2">
              <li>
                <Link
                  to="/privacy"
                  className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                >
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link
                  to="/terms"
                  className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                >
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link
                  to="/compliance"
                  className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                >
                  Trust & Safety
                </Link>
              </li>
              <li>
                <Link
                  to="/faq"
                  className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                >
                  FAQ
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact */}
          <div className="space-y-4">
            <h3 className="text-lg font-bold">Contact</h3>
            <a
              href="mailto:nick@collectiqapp.xyz"
              className="text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              nick@collectiqapp.xyz
            </a>
          </div>

          {/* Social Links */}
          <div className="space-y-4">
            <h3 className="text-lg font-bold">Follow Us</h3>
            <div className="flex space-x-4">
              <a
                href="https://www.instagram.com/cardcade.fun"
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted-foreground hover:text-foreground transition-colors"
                title="Instagram"
              >
                <Instagram className="h-5 w-5" />
              </a>
              <a
                href="https://x.com/thecardcade"
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted-foreground hover:text-foreground transition-colors"
                title="X (Twitter)"
              >
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
              </a>
              <a
                href="https://discord.gg/Pnm5yXbu8h"
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted-foreground hover:text-foreground transition-colors"
                title="Discord"
              >
                <FaDiscord className="h-5 w-5" />
              </a>
              <a
                href="https://www.tiktok.com/@cardcade.fun"
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted-foreground hover:text-foreground transition-colors"
                title="TikTok"
              >
                <FaTiktok className="h-5 w-5" />
              </a>
              {/* <a
                href="https://kick.com/streambet"
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted-foreground hover:text-foreground transition-colors"
                title="Kick"
              >
                <Gamepad2 className="h-5 w-5" />
              </a> */}
              {/* <a
                href="https://www.youtube.com/@streambet1"
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted-foreground hover:text-foreground transition-colors"
                title="YouTube"
              >
                <Youtube className="h-5 w-5" />
              </a> */}
            </div>
          </div>
        </div>

        <div className="mt-8 pt-8 border-t border-border">
          <p className="text-sm text-center text-muted-foreground">
            © {new Date().getFullYear()} collectIQ. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
};
