import './Home.css';
import { Link } from 'react-router-dom';

// Importing photos
import signpost from '../Assets/postcard.jpg';
import street from '../Assets/street.jpg';
import beach from '../Assets/beach.jpg';
import venice from '../Assets/venice.jpg';
import petra from '../Assets/petra.jpg';
import top1 from '../Assets/top1.jpg'
import top2 from '../Assets/top2.jpg'
import top3 from '../Assets/top3.jpg'
import top4 from '../Assets/top4.jpg'
import top5 from '../Assets/top5.jpg'
import { useState, useEffect } from 'react';
import PostcardStrip from '../Components/PostcardStrip.jsx';

//Photos that will be shown in the scroll strip
//--tilt = CSS var. that Home.css reads to rotate each card
const POSTCARDS = [
    {src: street, style: {'--tilt' : '-4deg'}},
    {src: signpost, style: {'--tilt' : '-3deg'}},
    {src: venice, style: {'--tilt' : '-5deg'}},
    {src: beach, style: {'--tilt' : '-6deg'}},
    {src: petra, style: {'--tilt' : '3deg'}}
];

const FLORIDA_CARDS = [
   {src: top1, style: {'--tilt' : '-6deg'}},
   {src: top2, style: {'--tilt' : '5deg'}},
   {src: top3, style: {'--tilt' : '-4deg'}},
   {src: top4, style: {'--tilt' : '3deg'}},
   {src: top5, style: {'--tilt' : '-5deg'}}
]

const CITIES_SHOWN = ['Gainesville', 'Miami', 'Tampa', 'Orlando', 'Lakeland', 'St. Petersburg', 'Naples', 'Pensacola', 'Tallahassee', 'St. Augustine']

function Home() {
    const [cityIndex, setCityIndex] = useState(0);

    //Rotating the cities and setting the timer for the letters displayed
    useEffect(() => {
        const id = setInterval(() => {
            setCityIndex((i) => (i+1) % CITIES_SHOWN.length);
        }, 2000);
        return () => clearInterval(id);
    }, []);

    return (
        //Here the strip is the visible window and track is the long row inside it that actually slides to the left
        //Also the list is rendered twice so the loop looks seamless, and the repeats after the 5 pics
        <main className="home">
            <PostcardStrip cards={FLORIDA_CARDS} reverse landscape />

            <div className="home-text">
                <p className="home-eyebrow">Skip the tourist traps</p>
                <h1 className="home-title">Loop</h1>
                <p className="home-slogan">
                    Your <span key={cityIndex} className="home-city">{CITIES_SHOWN[cityIndex]}</span>, unlocked
                </p>
                <Link to="/login" className="home-button">Start Exploring</Link>
            </div>

            <PostcardStrip cards={POSTCARDS} />
        </main> 
    );
}
export default Home;