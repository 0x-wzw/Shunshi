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
 * GET /api/hexagrams/[number]
 * Returns detailed information about a specific hexagram
 */
export async function GET(
    request: Request,
    { params }: { params: Promise<{ number: string }> }
) {
    try {
        const num = parseInt((await params).number);
        if (isNaN(num) || num < 1 || num > 64) {
            return NextResponse.json(
                { success: false, error: 'Hexagram number must be 1-64' },
                { status: 400 }
            );
        }
        
        const hexagram = getHexagram(num);
        if (!hexagram) {
            return NextResponse.json(
                { success: false, error: 'Hexagram not found' },
                { status: 404 }
            );
        }
        
        // Get related hexagrams
        const opposite = getOppositeHexagram(hexagram);
        const nuclear = getNuclearHexagram(hexagram);
        
        return NextResponse.json({
            success: true,
            data: {
                hexagram: {
                    number: hexagram.number,
                    name: hexagram.name,
                    binary: hexagram.binary,
                    trigrams: hexagram.trigrams,
                    attributes: hexagram.attributes,
                    judgment: hexagram.judgment,
                    image: hexagram.image,
                },
                relationships: {
                    opposite: {
                        number: opposite.number,
                        name: opposite.name,
                        binary: opposite.binary,
                    },
                    nuclear: {
                        number: nuclear.number,
                        name: nuclear.name,
                        binary: nuclear.binary,
                    },
                },
            }
        });
    } catch (error) {
        return NextResponse.json(
            { success: false, error: 'Failed to retrieve hexagram' },
            { status: 500 }
        );
    }
}

/**
 * POST /api/hexagrams/transform
 * Calculate transformed hexagram from moving lines
 */
export async function POST(request: Request) {
    try {
        const body = await request.json();
        const { hexagramNumber, movingLines } = body;
        
        const hexagram = getHexagram(hexagramNumber);
        if (!hexagram) {
            return NextResponse.json(
                { success: false, error: 'Invalid hexagram number' },
                { status: 400 }
            );
        }
        
        const validMovingLines = movingLines?.filter((l: number) => l >= 1 && l <= 6) || [];
        
        const result = getTransformedHexagram(hexagram, validMovingLines);
        
        return NextResponse.json({
            success: true,
            data: {
                original: {
                    number: hexagram.number,
                    name: hexagram.name,
                    binary: hexagram.binary,
                },
                transformed: {
                    number: result.hexagram.number,
                    name: result.hexagram.name,
                    binary: result.hexagram.binary,
                },
                movingLines: result.lines.map(l => ({
                    position: l.position,
                    value: l.value,
                    isChanging: l.isChanging,
                    isYang: l.isYang,
                })),
            }
        });
    } catch (error) {
        return NextResponse.json(
            { success: false, error: 'Failed to calculate transformation' },
            { status: 500 }
        );
    }
}
