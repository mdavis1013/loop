// Reusable scrolling strip of postcards
// cards = array of {src, style} obj to show
// reverse = true makes it slide the opposite way
// landscape = true uses wide, smaller cards

export default function PostcardStrip({cards, reverse = false, landscape = false}) {
    return (
        <div className={`postcard-strip ${landscape ? 'postcard-strip--landscape' : ''}`}>
            <div className={`postcard-track ${reverse ? 'postcard-track--reverse' : ''}`}>
                {[...cards, ...cards].map((p, i) => (
                    <img key={i} src={p.src} alt="" className="postcard" style={p.style} />
                ))}
            </div>
        </div>
    );
}