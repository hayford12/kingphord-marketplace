import Link from 'next/link';
import { Head } from './ui';
export default () => <><Head title="We can’t find that page" /><main className="page"><p className="soft">The link may be old or typed wrong.</p><Link className="btn" href="/">Find a salon</Link></main></>;
