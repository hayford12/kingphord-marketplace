'use client';
export default ({ reset }: { reset: () => void }) => <><header className="head"><h1>Something went wrong</h1></header><main className="page"><p className="soft">It’s our fault, not yours. If you were booking, check My bookings before you try again.</p><button className="btn" onClick={reset}>Try again</button><a className="btn line" href="/my-bookings">My bookings</a></main></>;
