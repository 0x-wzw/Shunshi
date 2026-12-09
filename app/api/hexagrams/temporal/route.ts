import { NextResponse } from 'next/server';
import {
    getHexagram,
    getOppositeHexagram,
    getNuclearHexagram,
    getTransformedHexagram,
    jdnToHexagram,
    hourToHexagram,
    analyzeStateSpace,
    calculateTrajectory,
    hexagramRelationship,
} from '@/lib/celestial/hexagrams';
import { calculateDayPillar, dateToJulianDate } from '@/lib/celestial/time';

/**
 * GET /api/hexagrams/temporal
 * Get hexagram based on temporal position
 */
export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const dateParam = searchParams.get('date');
        const type = searchParams.get('type') || 'day'; // 'day', 'hour'
        
        const date = dateParam ? new Date(dateParam) : new Date();
        
        let hexagram;
        
        if (type === 'day') {
            const jdn = dateToJulianDate(date);
            hexagram = jdnToHexagram(Math.floor(jdn + 0.5));
        } else if (type === 'hour') {
            const hour = date.getHours();
            hexagram = hourToHexagram(hour);
        } else {
            return NextResponse.json(
                { success: false, error: 'Invalid temporal type' },
                { status: 400 }
            );
        }
        
        // Get day pillar for correlation
        const jdn = dateToJulianDate(date);
        const dayPillar = calculateDayPillar(Math.floor(jdn + 0.5));
        
        return NextResponse.json({
            success: true,
            data: {
                timestamp: date.toISOString(),
                temporalType: type,
                hexagram: {
                    number: hexagram.number,
                    name: hexagram.name,
                    binary: hexagram.binary,
                    judgment: hexagram.judgment,
                    attributes: hexagram.attributes,
                },
                correlation: {
                    dayPillar: {
                        stem: dayPillar.stem,
                        branch: dayPillar.branch,
                        element: dayPillar.stemElement,
                    },
                    elementResonance: dayPillar.stemElement === hexagram.attributes.element 
                        ? 'strong' 
                        : 'moderate',
                }
            }
        });
    } catch (error) {
        return NextResponse.json(
            { success: false, error: 'Failed to calculate temporal hexagram' },
            { status: 500 }
        );
    }
}
