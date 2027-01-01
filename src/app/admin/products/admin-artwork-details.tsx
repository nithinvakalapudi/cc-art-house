type ArtworkDetails = {
  inspiration?: string | null;
  care_instructions?: string | null;
  creation_hours?: number | null;
  edition_number?: number | null;
  edition_total?: number | null;
  palette?: string[] | null;
  room_tags?: string[] | null;
  artist_video_url?: string | null;
  reference_image_url?: string | null;
  completed_image_url?: string | null;
};

export default function AdminArtworkDetails({ painting }: { painting?: ArtworkDetails }) {
  return (
    <>
      <div className="full">
        <h2>Artwork details</h2>
        <p className="muted">Add the details you can confirm. Leave unknown or inapplicable details blank.</p>
      </div>
      <label className="field full">Artist inspiration<textarea name="inspiration" rows={3} defaultValue={painting?.inspiration || ''} placeholder="The memory, place, or idea behind this piece"/></label>
      <label className="field full">Care instructions<textarea name="care_instructions" rows={3} defaultValue={painting?.care_instructions || ''} placeholder="How the collector should protect and clean the artwork"/></label>
      <label className="field">Creation time in hours<input name="creation_hours" type="number" min="1" max="10000" defaultValue={painting?.creation_hours || ''}/></label>
      <label className="field">Edition number<input name="edition_number" type="number" min="1" defaultValue={painting?.edition_number || ''} placeholder="1"/></label>
      <label className="field">Edition total<input name="edition_total" type="number" min="1" defaultValue={painting?.edition_total || ''} placeholder="Blank means original 1 of 1"/></label>
      <label className="field">Colour palette<input name="palette" defaultValue={(painting?.palette || []).join(', ')} placeholder="terracotta, indigo, gold"/></label>
      <label className="field">Suggested rooms<input name="room_tags" defaultValue={(painting?.room_tags || []).join(', ')} placeholder="living room, entryway, bedroom"/></label>
      <label className="field full">Artist video URL<input type="url" name="artist_video_url" defaultValue={painting?.artist_video_url || ''} placeholder="https://…"/></label>
      <label className="field">Before/reference image URL<input name="reference_image_url" defaultValue={painting?.reference_image_url || ''} placeholder="Use only with customer permission"/></label>
      <label className="field">Finished artwork image URL<input name="completed_image_url" defaultValue={painting?.completed_image_url || ''}/></label>
    </>
  );
}
