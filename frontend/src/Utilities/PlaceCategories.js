export const CATEGORIES = {
    restaurant: {
        label: 'Restaurants',
        color: '#D45151',
        icon: '🍴'
    },
    nature: {
        label: 'Parks & Nature',
        color: '#39945A',
        icon: '🌳'
    },
    nightlife: {
        label: 'Nightlife',
        color: '#8B5CC7',
        icon: '🪩'
    },
    coffee: {
        label: 'Coffee & Cafés',
        color: '#A97749',
        icon: '☕'
    },
    attraction: {
        label: 'Attractions',
        color: '#397FB8',
        icon: '⭐'
    },
    shopping: {
        label: 'Shopping',
        color: '#DB943B',
        icon: '🛍'
    },
    entertainment: {
        label: 'Entertainment',
        color: '#D16B9E',
        icon: '🎭'
    },
    other: {
        label: 'Other',
        color: '#7D8790',
        icon: '•'
    }
};


function classifyType(type) {
    if (!type) return null;

    if (['night_club', 'bar', 'pub', 'wine_bar'].includes(type)) {
        return 'nightlife';
    }

    if (['coffee_shop', 'cafe', 'tea_house', 'bakery'].includes(type)) {
        return 'coffee';
    }

    if (type.includes('restaurant') || type === 'bar_and_grill') {
        return 'restaurant';
    }

    if (['park', 'city_park', 'national_park', 'garden',
         'hiking_area', 'beach', 'botanical_garden'].includes(type)) {
        return 'nature';
    }

    if (['movie_theater', 'bowling_alley', 'amusement_park', 'amusement_center', 'video_arcade',
         'concert_hall', 'performing_arts_theater', 'event_venue', 'community_center'].includes(type)) {
        return 'entertainment';
    }

    if (['museum', 'tourist_attraction', 'art_gallery',
         'historical_landmark', 'zoo', 'aquarium'].includes(type)) {
        return 'attraction';
    }

    if (type.endsWith('_store') ||
        ['shopping_mall', 'store', 'market'].includes(type)) {
        return 'shopping';
    }

    return null;
}

export function getPlaceCategory(place) {
    const primaryCategory = classifyType(place.primaryType);

    if (primaryCategory) {
        return primaryCategory;
    }

    for (const type of place.types || []) {
        const category = classifyType(type);

        if (category) {
            return category;
        }
    }

    if (Object.hasOwn(CATEGORIES, place.category)) {
        return place.category;
    }

    return classifyType(place.category) || 'other';
}